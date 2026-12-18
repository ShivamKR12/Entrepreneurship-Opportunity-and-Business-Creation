import os
import subprocess
import sys

def main():
    print("==================================================")
    print("           Coursera Course Downloader             ")
    print("==================================================")
    print("\nTo download courses, you need your CAUTH cookie from Coursera.")
    print("How to find your CAUTH cookie:")
    print(" 1. Log into Coursera in your web browser.")
    print(" 2. Press F12 to open Developer Tools.")
    print(" 3. Go to the 'Application' (Chrome/Edge) or 'Storage' (Firefox) tab.")
    print(" 4. Expand 'Cookies' on the left side and select 'https://www.coursera.org'.")
    print(" 5. Find the cookie named 'CAUTH' and copy its entire Value.")
    print("-" * 50)
    
    cauth = input("Paste your CAUTH cookie value here: ").strip()
    if not cauth:
        print("Error: CAUTH cookie cannot be empty.")
        return

    print("\nNext, provide the course slug(s) you want to download.")
    print("Note: Since you linked a Coursera *Program*, you'll need to open the specific courses")
    print("within that program to find their slugs.")
    print("Example: If a course URL is https://www.coursera.org/learn/python-network-data")
    print("         The slug is: python-network-data")
    print("You can enter multiple course slugs separated by spaces.")
    print("-" * 50)
    
    raw_slugs = input("Enter course slug(s): ").strip()
    if not raw_slugs:
        print("Error: Course slug cannot be empty.")
        return

    # Automatically extract the slug if the user pasted a full URL
    parsed_slugs = []
    for s in raw_slugs.split():
        if "coursera.org/learn/" in s:
            # Extract the part right after /learn/
            parts = s.split("coursera.org/learn/")
            if len(parts) > 1:
                extracted = parts[1].split("/")[0]
                parsed_slugs.append(extracted)
        else:
            parsed_slugs.append(s)
            
    slugs = " ".join(parsed_slugs)
    print(f"Parsed course slug(s): {slugs}")

    print("\nOptions: Do you want to download quizzes and Jupyter notebooks if available? (y/n)")
    extra = input("Choice (default y): ").strip().lower()
    
    command = [
        "coursera-dl",
        "--cauth", cauth,
        "--video-resolution", "720p"
    ]
    
    if extra != 'n':
        command.extend(["--download-quizzes", "--download-notebooks"])
        
    command.extend(slugs.split())

    print(f"\nExecuting: {' '.join(command)}")
    print("\nStarting download... (Videos and materials will be saved in the current directory)")
    
    try:
        subprocess.run(command, check=True)
        print("\n✅ Download completed successfully!")
    except subprocess.CalledProcessError as e:
        print(f"\n❌ An error occurred during the download. Error code: {e.returncode}")
        print("This often happens if the CAUTH cookie is expired or invalid. Try copying it again.")
    except FileNotFoundError:
        print("\n❌ Error: 'coursera-dl' is not recognized. It might not be installed correctly.")

if __name__ == "__main__":
    main()
